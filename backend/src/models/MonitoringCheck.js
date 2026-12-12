import mongoose from 'mongoose';

const monitoringCheckSchema = new mongoose.Schema({
  website: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Website',
    required: true,
    index: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  status: {
    type: String,
    enum: ['UP', 'DOWN', 'SLOW'],
    required: true,
  },
  responseTime: {
    type: Number,
    required: true,
  },
  statusCode: {
    type: Number,
    default: null,
  },
  errorDetails: {
    type: String,
    default: null,
  },
  checkedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Speeds up loading the latest checks for a specific website
monitoringCheckSchema.index({ website: 1, checkedAt: -1 });

const MonitoringCheck = mongoose.model('MonitoringCheck', monitoringCheckSchema);
export default MonitoringCheck;