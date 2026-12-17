import { authorized, loadAccounts, checkAccount } from '../lib/monitor.js';
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store, private');
  if (req.method !== 'GET') {res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
  if (!process.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN.length < 32) return res.status(503).json({error:'Admin token not configured'});
  if (!authorized(req.headers.authorization, process.env.ADMIN_TOKEN)) return res.status(401).json({error:'Invalid access token'});
  let accounts;
  try { accounts=loadAccounts(process.env.INFERWAY_ACCOUNTS); } catch { return res.status(503).json({error:'Invalid account configuration'}); }
  const id=req.query?.id;
  if (id === undefined) return res.status(200).json({accounts:accounts.map(({id,name})=>({id,name}))});
  const account=accounts.find(a=>a.id===id);
  if (!account) return res.status(404).json({error:'Account not found'});
  return res.status(200).json(await checkAccount(account));
}
