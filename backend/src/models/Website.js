import mongoose from 'mongoose';

const websiteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Website name is required'],
      trim: true,
      maxlength: [100, 'Website name cannot exceed 100 characters'],
    },
    url: {
      type: String,
      required: [true, 'Website URL is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['UP', 'DOWN', 'SLOW', 'PENDING'],
      default: 'PENDING',
    },
    lastResponseTime: {
      type: Number,
      default: null,
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    totalChecks: {
      type: Number,
      default: 0,
    },
    successfulChecks: {
      type: Number,
      default: 0,
    },
    uptimePercentage: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Website = mongoose.model('Website', websiteSchema);
export default Website;