// Only called from the server; the admin REST helper never forwards browser credentials.
// RPC parameters are structured, not interpolated PostgREST filters.
export function accountStateStore(rest) {
  async function rpc(name,args) {
    const rows=await rest('rpc/'+name,{method:'POST',body:JSON.stringify(args),signal:AbortSignal.timeout(10000)})
    if(!Array.isArray(rows)||rows.length>1)throw new Error('STATE_STORE_PROTOCOL')
    return rows[0]??null
  }
  return {
    read:(uid,module,slot)=>rpc('ajn_account_state_read',{p_uid:uid,p_module:module,p_slot:slot}),
    cas:(uid,module,slot,expected,progress)=>rpc('ajn_account_state_write',{p_uid:uid,p_module:module,p_slot:slot,p_expected:expected,p_progress:progress})
  }
}
