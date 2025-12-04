import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Movie, MovieDocument } from './schemas/movie.schema';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { QueryMoviesDto } from './dto/query-movies.dto';

export interface PaginatedResponse {
  data: MovieDocument[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class MoviesService {
  constructor(
    @InjectModel(Movie.name) private movieModel: Model<MovieDocument>,
  ) {}

  async create(
    userId: string,
    createMovieDto: CreateMovieDto,
  ): Promise<MovieDocument> {
    // Get the highest position for this user
    const lastMovie = await this.movieModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .sort({ position: -1 })
      .exec();

    const position = lastMovie ? lastMovie.position + 1 : 1;

    const movie = new this.movieModel({
      ...createMovieDto,
      userId: new Types.ObjectId(userId),
      position,
      watchedAt: createMovieDto.watched ? createMovieDto.watchedAt || new Date() : undefined,
    });

    return movie.save();
  }

  async findAll(
    userId: string,
    query: QueryMoviesDto,
  ): Promise<PaginatedResponse> {
    const {
      watched,
      page = 1,
      limit = 50,
      search,
      addedBy,
      position,
      positionFrom,
      positionTo,
    } = query;

    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };

    if (watched !== undefined) {
      filter.watched = watched;
    }

    if (search) {
      filter.title = { $regex: search, $options: 'i' };
    }

    if (addedBy) {
      filter.addedBy = { $regex: addedBy, $options: 'i' };
    }

    if (position) {
      filter.position = position;
    } else {
      // Position range filter
      if (positionFrom || positionTo) {
        filter.position = {};
        if (positionFrom) {
          (filter.position as Record<string, number>).$gte = positionFrom;
        }
        if (positionTo) {
          (filter.position as Record<string, number>).$lte = positionTo;
        }
      }
    }

    const [movies, total] = await Promise.all([
      this.movieModel
        .find(filter)
        .sort({ position: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.movieModel.countDocuments(filter).exec(),
    ]);

    return {
      data: movies,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, userId: string): Promise<MovieDocument> {
    const movie = await this.movieModel.findById(id).exec();

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    if (movie.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have access to this movie');
    }

    return movie;
  }

  async update(
    id: string,
    userId: string,
    updateMovieDto: UpdateMovieDto,
  ): Promise<MovieDocument> {
    const movie = await this.findOne(id, userId);

    // If marking as watched and no watchedAt provided, set it now
    if (updateMovieDto.watched && !updateMovieDto.watchedAt && !movie.watched) {
      updateMovieDto.watchedAt = new Date().toISOString();
    }

    // If marking as watched, remove from draw list
    if (updateMovieDto.watched === true && movie.inDrawList) {
      const removedPosition = movie.drawListPosition;

      // Update the movie
      const updatedMovie = (await this.movieModel
        .findByIdAndUpdate(
          id,
          {
            ...updateMovieDto,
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

    // If unmarking as watched, clear watchedAt and rating
    if (updateMovieDto.watched === false) {
      const updateData = {
        ...updateMovieDto,
        watchedAt: undefined,
        rating: undefined,
      };

      return this.movieModel
        .findByIdAndUpdate(
          id,
          { $set: updateData, $unset: { watchedAt: '', rating: '' } },
          { new: true },
        )
        .exec() as Promise<MovieDocument>;
    }

    return this.movieModel
      .findByIdAndUpdate(id, updateMovieDto, { new: true })
      .exec() as Promise<MovieDocument>;
  }

  async remove(id: string, userId: string): Promise<void> {
    const movie = await this.findOne(id, userId);
    const deletedPosition = movie.position;

    await this.movieModel.findByIdAndDelete(id).exec();

    // Update positions of movies after the deleted one
    await this.movieModel
      .updateMany(
        {
          userId: new Types.ObjectId(userId),
          position: { $gt: deletedPosition },
        },
        { $inc: { position: -1 } },
      )
      .exec();
  }

  async reorder(
    id: string,
    userId: string,
    newPosition: number,
  ): Promise<MovieDocument> {
    const movie = await this.findOne(id, userId);
    const currentPosition = movie.position;

    if (currentPosition === newPosition) {
      return movie;
    }

    // Get the total count to validate new position
    const totalMovies = await this.movieModel
      .countDocuments({ userId: new Types.ObjectId(userId) })
      .exec();

    if (newPosition > totalMovies) {
      newPosition = totalMovies;
    }

    if (newPosition < 1) {
      newPosition = 1;
    }

    // Update positions of other movies
    if (newPosition > currentPosition) {
      // Moving down: decrease position of movies in between
      await this.movieModel
        .updateMany(
          {
            userId: new Types.ObjectId(userId),
            position: { $gt: currentPosition, $lte: newPosition },
          },
          { $inc: { position: -1 } },
        )
        .exec();
    } else {
      // Moving up: increase position of movies in between
      await this.movieModel
        .updateMany(
          {
            userId: new Types.ObjectId(userId),
            position: { $gte: newPosition, $lt: currentPosition },
          },
          { $inc: { position: 1 } },
        )
        .exec();
    }

    // Update the movie's position
    return this.movieModel
      .findByIdAndUpdate(id, { position: newPosition }, { new: true })
      .exec() as Promise<MovieDocument>;
  }

  async getUnwatchedMovies(userId: string): Promise<MovieDocument[]> {
    return this.movieModel
      .find({
        userId: new Types.ObjectId(userId),
        watched: false,
      })
      .sort({ position: 1 })
      .exec();
  }

  async getStats(userId: string): Promise<{
    total: number;
    watched: number;
    unwatched: number;
    averageRating: number | null;
  }> {
    const [total, watched, ratingResult] = await Promise.all([
      this.movieModel.countDocuments({ userId: new Types.ObjectId(userId) }).exec(),
      this.movieModel.countDocuments({ userId: new Types.ObjectId(userId), watched: true }).exec(),
      this.movieModel
        .aggregate([
          { $match: { userId: new Types.ObjectId(userId), rating: { $exists: true, $ne: null } } },
          { $group: { _id: null, avgRating: { $avg: '$rating' } } },
        ])
        .exec(),
    ]);

    return {
      total,
      watched,
      unwatched: total - watched,
      averageRating: ratingResult.length > 0 ? Math.round(ratingResult[0].avgRating * 10) / 10 : null,
    };
  }
}
