import mongoose from 'mongoose';

const boughtPlayerSchema = new mongoose.Schema({
  playerId: { type: String, required: true },
  name: { type: String, required: true },
  country: { type: String, default: '' },
  role: { type: String, default: '' },
  isOverseas: { type: Boolean, default: false },
  purchasePrice: { type: Number, required: true, min: 0 }
}, { _id: false });

const squadSchema = new mongoose.Schema({
  teamId: { type: String, required: true, unique: true, index: true },
  teamName: { type: String, required: true },
  remainingPurse: { type: Number, required: true, min: 0 },
  maxSlots: { type: Number, required: true, min: 0 },
  purchasedPlayers: { type: [boughtPlayerSchema], default: [] }
}, { timestamps: true, collection: 'squads' });

squadSchema.virtual('totalPurchased').get(function () { return this.purchasedPlayers.length; });
squadSchema.set('toJSON', { virtuals: true });

export default mongoose.model('Squad', squadSchema);
