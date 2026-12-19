import type {Handlers} from '../../lib/bo'
import {dbReady} from '../../server/generated'
export const handlers:Handlers={
 'GET health':async()=>{
  const db=await dbReady().catch(()=>false)
  return {status:db?'ok':'degraded',db,revision:process.env.BUILD_REVISION || 'local'}
 }
}
