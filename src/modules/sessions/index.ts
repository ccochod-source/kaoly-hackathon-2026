import type {Handlers,Row,Store} from '../../lib/bo'
const session:Handlers[string]=async (_,ctx)=>(ctx.store as Store & {session():Promise<Row>}).session()
export const handlers:Handlers={
 'POST sessions':session,
 'POST sessions/join':session,
 'POST sessions/reset':session,
 'GET events':session
}
