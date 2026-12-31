import mongoose from 'mongoose';
import Squad from '../models/Squad.js';
import { getTeams, getPlayers, priceOf } from '../services/masterData.js';

const LIMIT = 25;
const serialize = (doc, teamData = {}) => {
  const purchasedPlayers = doc.purchasedPlayers || [];
  const maxSlots = Number(doc.maxSlots ?? teamData.slotsLeft ?? LIMIT);
  return {
    _id: doc._id,
    team: { id: doc.teamId, name: doc.teamName },
    teamId: doc.teamId,
    teamName: doc.teamName,
    remainingPurse: doc.remainingPurse,
    maxSlots,
    purchasedPlayers,
    totalPurchased: purchasedPlayers.length,
    remainingSlots: Math.max(0, maxSlots - purchasedPlayers.length),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
};

export async function getSquads(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Database is not connected; saved squads cannot be loaded.' });
    const all = await Squad.find().sort({ teamName: 1 }).lean();
    const teams = await getTeams();
    const byId = new Map(teams.map(team => [String(team.id), team]));
    const squads = all.map(doc => serialize(doc, byId.get(String(doc.teamId)) || {}));
    const result = { squads };
    if (req.query.teamId) result.squad = squads.find(item => item.teamId === String(req.query.teamId)) || null;
    return res.json(result);
  } catch (error) { return next(error); }
}

export async function saveSquad(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Database is not connected; purchase was not saved.' });
    const teamId = String(req.body?.teamId ?? '').trim();
    const ids = req.body?.boughtPlayerIds ?? req.body?.playerIds;
    if (!teamId || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'teamId and a non-empty boughtPlayerIds array are required.' });
    }
    if (ids.some(id => id === null || id === undefined || String(id).trim() === '')) {
      return res.status(400).json({ message: 'Every bought player ID must be a valid ID.' });
    }
    const normalizedIds = ids.map(String);
    if (new Set(normalizedIds).size !== normalizedIds.length) {
      return res.status(409).json({ message: 'Duplicate player IDs are not allowed in one purchase.' });
    }

    const [teams, players] = await Promise.all([getTeams(), getPlayers()]);
    const team = teams.find(item => String(item.id) === teamId);
    if (!team) return res.status(404).json({ message: 'Selected team was not found in the live team data.' });
    const current = await Squad.findOne({ teamId });
    const alreadyOwned = new Set((current?.purchasedPlayers || []).map(item => String(item.playerId)));
    if (normalizedIds.some(id => alreadyOwned.has(id))) {
      return res.status(409).json({ message: 'At least one selected player has already been purchased for this team.' });
    }

    const maxSlots = Number(current?.maxSlots ?? team.slotsLeft ?? LIMIT);
    const currentCount = current?.purchasedPlayers?.length || 0;
    if (!Number.isFinite(maxSlots) || maxSlots < 0 || currentCount + normalizedIds.length > maxSlots) {
      return res.status(409).json({ message: `Not enough roster slots. ${Math.max(0, maxSlots - currentCount)} slot(s) remain.` });
    }

    const chosen = normalizedIds.map(id => players.find(player => String(player.id) === id));
    if (chosen.some(player => !player)) return res.status(404).json({ message: 'One or more players were not found in the live auction data.' });
    const priced = chosen.map(player => ({ player, price: priceOf(player) }));
    if (priced.some(item => !Number.isFinite(item.price) || item.price < 0)) {
      return res.status(422).json({ message: 'A selected player has an invalid base price in the source data.' });
    }
    const cost = priced.reduce((sum, item) => sum + item.price, 0);
    const initialPurse = Number(team.remainingPurse);
    const purse = current ? Number(current.remainingPurse) : initialPurse;
    if (!Number.isFinite(initialPurse) || initialPurse < 0 || !Number.isFinite(purse) || purse < 0) {
      return res.status(422).json({ message: 'Team purse data is invalid.' });
    }
    if (cost > purse + 1e-9) return res.status(409).json({ message: `Insufficient purse. Need ₹${cost.toFixed(2)} Cr; ₹${purse.toFixed(2)} Cr remains.` });

    const newPlayers = priced.map(({ player, price }) => ({
      playerId: String(player.id), name: player.name, country: player.country || '',
      role: player.role || '', isOverseas: Boolean(player.isOverseas), purchasePrice: price
    }));
    let doc;
    if (current) {
      current.teamName = team.name;
      current.maxSlots = maxSlots;
      current.remainingPurse = Number((purse - cost).toFixed(2));
      current.purchasedPlayers.push(...newPlayers);
      doc = await current.save();
    } else {
      doc = await Squad.create({
        teamId, teamName: team.name, maxSlots,
        remainingPurse: Number((initialPurse - cost).toFixed(2)), purchasedPlayers: newPlayers
      });
    }
    return res.status(200).json({ message: 'Squad saved successfully.', squad: serialize(doc, team) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'A squad for this team was saved concurrently. Reload the squad and retry.' });
    return next(error);
  }
}
