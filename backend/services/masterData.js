const TEAMS_URL='https://raw.githubusercontent.com/cosmovancetechnologies/cosmocric_apis/refs/heads/main/teams_list';
const PLAYERS_URL='https://raw.githubusercontent.com/cosmovancetechnologies/cosmocric_apis/refs/heads/main/auction_player_list';
async function fetchJson(url){const r=await fetch(url);if(!r.ok)throw new Error(`Master data unavailable (${r.status})`);return r.json()}
export async function getTeams(){const d=await fetchJson(TEAMS_URL);return Array.isArray(d)?d:d.teams||[]}
export async function getPlayers(){const d=await fetchJson(PLAYERS_URL);return Array.isArray(d)?d:d.players||[]}
export function priceOf(p){const n=typeof p.basePrice==='number'?p.basePrice:Number(String(p.basePrice??'').replace(/[^\d.]/g,''));return Number.isFinite(n)?n:NaN}
