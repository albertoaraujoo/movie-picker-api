import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type MovieDocument = Movie & Document;

@Schema({
  timestamps: true,
  toJSON: {
    transform: (_, ret: Record<string, unknown>) => {
      delete ret.__v;
      return ret;
    },
  },
})
export class Movie {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 200 })
  title: string;

  @Prop({ trim: true, maxlength: 50 })
  year?: string;

  @Prop({ trim: true, maxlength: 100 })
  director?: string;

  @Prop({ trim: true, maxlength: 100 })
  genre?: string;

  @Prop({ trim: true, maxlength: 500 })
  notes?: string;

  @Prop({ trim: true, maxlength: 100 })
  addedBy?: string;

  @Prop({ default: false })
  watched: boolean;

  @Prop({ type: Date })
  watchedAt?: Date;

  @Prop({ type: Number, min: 0, max: 5 })
  rating?: number;

  @Prop({ type: Number, required: true })
  position: number;

  @Prop({ default: false })
  inDrawList: boolean;

  @Prop({ type: Number })
  drawListPosition?: number;
}

export const MovieSchema = SchemaFactory.createForClass(Movie);

// Compound indexes for faster queries
MovieSchema.index({ userId: 1, position: 1 });
MovieSchema.index({ userId: 1, watched: 1 });
MovieSchema.index({ userId: 1, inDrawList: 1, drawListPosition: 1 });
