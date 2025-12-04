import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Movie, MovieDocument } from '../movies/schemas/movie.schema';
import { QueryDrawListDto } from './dto/query-draw-list.dto';

const MAX_DRAW_LIST_SIZE = 30;

@Injectable()
export class DrawListService {
  constructor(
    @InjectModel(Movie.name) private movieModel: Model<MovieDocument>,
  ) {}

  async getDrawList(
    userId: string,
    query?: QueryDrawListDto,
  ): Promise<MovieDocument[]> {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      inDrawList: true,
    };

    if (query) {
      if (query.search) {
        filter.title = { $regex: query.search, $options: 'i' };
      }

      if (query.addedBy) {
        filter.addedBy = { $regex: query.addedBy, $options: 'i' };
      }

      if (query.position) {
        filter.drawListPosition = query.position;
      } else if (query.positionFrom || query.positionTo) {
        filter.drawListPosition = {};
        if (query.positionFrom) {
          (filter.drawListPosition as Record<string, number>).$gte = query.positionFrom;
        }
        if (query.positionTo) {
          (filter.drawListPosition as Record<string, number>).$lte = query.positionTo;
        }
      }
    }

    return this.movieModel
      .find(filter)
      .sort({ drawListPosition: 1 })
      .exec();
  }

  async addToDrawList(movieId: string, userId: string): Promise<MovieDocument> {
    const movie = await this.movieModel.findById(movieId).exec();

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    if (movie.userId.toString() !== userId) {
      throw new BadRequestException('You do not have access to this movie');
    }

    if (movie.inDrawList) {
      throw new BadRequestException('Movie is already in the draw list');
    }

    if (movie.watched) {
      throw new BadRequestException('Cannot add watched movies to the draw list');
    }

    // Check draw list size
    const drawListCount = await this.movieModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .exec();

    if (drawListCount >= MAX_DRAW_LIST_SIZE) {
      throw new BadRequestException(
        `Draw list is full. Maximum ${MAX_DRAW_LIST_SIZE} movies allowed`,
      );
    }

    // Get the last position in draw list
    const lastInDrawList = await this.movieModel
      .findOne({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .sort({ drawListPosition: -1 })
      .exec();

    const newPosition = lastInDrawList
      ? (lastInDrawList.drawListPosition || 0) + 1
      : 1;

    return this.movieModel
      .findByIdAndUpdate(
        movieId,
        {
          inDrawList: true,
          drawListPosition: newPosition,
        },
        { new: true },
      )
      .exec() as Promise<MovieDocument>;
  }

  async removeFromDrawList(
    movieId: string,
    userId: string,
  ): Promise<MovieDocument> {
    const movie = await this.movieModel.findById(movieId).exec();

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    if (movie.userId.toString() !== userId) {
      throw new BadRequestException('You do not have access to this movie');
    }

    if (!movie.inDrawList) {
      throw new BadRequestException('Movie is not in the draw list');
    }

    const removedPosition = movie.drawListPosition;

    // Remove from draw list
    const updatedMovie = (await this.movieModel
      .findByIdAndUpdate(
        movieId,
        {
          inDrawList: false,
          $unset: { drawListPosition: '' },
        },
        { new: true },
      )
      .exec()) as MovieDocument;

    // Update positions of other movies in draw list
    if (removedPosition) {
      await this.movieModel
        .updateMany(
          {
            userId: new Types.ObjectId(userId),
            inDrawList: true,
            drawListPosition: { $gt: removedPosition },
          },
          { $inc: { drawListPosition: -1 } },
        )
        .exec();
    }

    return updatedMovie;
  }

  async drawRandomMovie(userId: string): Promise<MovieDocument> {
    // Get all unwatched movies not in draw list
    const eligibleMovies = await this.movieModel
      .find({
        userId: new Types.ObjectId(userId),
        watched: false,
        inDrawList: false,
      })
      .exec();

    if (eligibleMovies.length === 0) {
      throw new BadRequestException(
        'No eligible movies to draw. All unwatched movies are already in the draw list',
      );
    }

    // Check if draw list is full
    const drawListCount = await this.movieModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .exec();

    if (drawListCount >= MAX_DRAW_LIST_SIZE) {
      throw new BadRequestException(
        `Draw list is full. Maximum ${MAX_DRAW_LIST_SIZE} movies allowed`,
      );
    }

    // Random selection
    const randomIndex = Math.floor(Math.random() * eligibleMovies.length);
    const selectedMovie = eligibleMovies[randomIndex];

    // Get the last position in draw list
    const lastInDrawList = await this.movieModel
      .findOne({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .sort({ drawListPosition: -1 })
      .exec();

    const newPosition = lastInDrawList
      ? (lastInDrawList.drawListPosition || 0) + 1
      : 1;

    // Add to draw list at the last position
    return this.movieModel
      .findByIdAndUpdate(
        selectedMovie._id,
        {
          inDrawList: true,
          drawListPosition: newPosition,
        },
        { new: true },
      )
      .exec() as Promise<MovieDocument>;
  }

  async reorderDrawList(
    movieId: string,
    userId: string,
    newPosition: number,
  ): Promise<MovieDocument> {
    const movie = await this.movieModel.findById(movieId).exec();

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    if (movie.userId.toString() !== userId) {
      throw new BadRequestException('You do not have access to this movie');
    }

    if (!movie.inDrawList) {
      throw new BadRequestException('Movie is not in the draw list');
    }

    const currentPosition = movie.drawListPosition;
    if (!currentPosition || currentPosition === newPosition) {
      return movie;
    }

    // Get the total count to validate new position
    const drawListCount = await this.movieModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .exec();

    if (newPosition > drawListCount) {
      newPosition = drawListCount;
    }

    if (newPosition < 1) {
      newPosition = 1;
    }

    // Update positions of other movies
    if (newPosition > currentPosition) {
      // Moving down
      await this.movieModel
        .updateMany(
          {
            userId: new Types.ObjectId(userId),
            inDrawList: true,
            drawListPosition: { $gt: currentPosition, $lte: newPosition },
          },
          { $inc: { drawListPosition: -1 } },
        )
        .exec();
    } else {
      // Moving up
      await this.movieModel
        .updateMany(
          {
            userId: new Types.ObjectId(userId),
            inDrawList: true,
            drawListPosition: { $gte: newPosition, $lt: currentPosition },
          },
          { $inc: { drawListPosition: 1 } },
        )
        .exec();
    }

    return this.movieModel
      .findByIdAndUpdate(movieId, { drawListPosition: newPosition }, { new: true })
      .exec() as Promise<MovieDocument>;
  }

  async fillDrawList(userId: string): Promise<MovieDocument[]> {
    // Get current draw list count
    const drawListCount = await this.movieModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .exec();

    const slotsAvailable = MAX_DRAW_LIST_SIZE - drawListCount;

    if (slotsAvailable <= 0) {
      throw new BadRequestException('Draw list is already full');
    }

    // Get eligible movies (unwatched and not in draw list)
    const eligibleMovies = await this.movieModel
      .find({
        userId: new Types.ObjectId(userId),
        watched: false,
        inDrawList: false,
      })
      .sort({ position: 1 })
      .limit(slotsAvailable)
      .exec();

    if (eligibleMovies.length === 0) {
      throw new BadRequestException('No eligible movies available');
    }

    // Get the last position in draw list
    const lastInDrawList = await this.movieModel
      .findOne({
        userId: new Types.ObjectId(userId),
        inDrawList: true,
      })
      .sort({ drawListPosition: -1 })
      .exec();

    let nextPosition = lastInDrawList
      ? (lastInDrawList.drawListPosition || 0) + 1
      : 1;

    // Add movies to draw list
    const addedMovies: MovieDocument[] = [];
    for (const movie of eligibleMovies) {
      const updated = await this.movieModel
        .findByIdAndUpdate(
          movie._id,
          {
            inDrawList: true,
            drawListPosition: nextPosition,
          },
          { new: true },
        )
        .exec();

      if (updated) {
        addedMovies.push(updated);
        nextPosition++;
      }
    }

    return addedMovies;
  }

  async clearDrawList(userId: string): Promise<{ cleared: number }> {
    const result = await this.movieModel
      .updateMany(
        {
          userId: new Types.ObjectId(userId),
          inDrawList: true,
        },
        {
          inDrawList: false,
          $unset: { drawListPosition: '' },
        },
      )
      .exec();

    return { cleared: result.modifiedCount };
  }
}
