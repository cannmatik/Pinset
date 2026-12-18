import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing'
import {initializeApp,deleteApp} from 'firebase/app'
import {getAuth,connectAuthEmulator,signInAnonymously,linkWithCredential,GoogleAuthProvider,signOut} from 'firebase/auth'
import {setLogLevel} from 'firebase/firestore'
import {identify} from '../../netlify/functions/_lib/access.mjs'

const projectId='demo-pinset'
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18088')
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19099')
const app=initializeApp({projectId,apiKey:'demo-key'})
const auth=getAuth(app)
connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true})
setLogLevel('silent')
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:18088,rules:readFileSync('firestore.rules','utf8')}})
try{
  const {user}=await signInAnonymously(auth)
  const uid=user.uid
  assert(user.isAnonymous)
  await assert.rejects(identify(await user.getIdToken(true)))
  const path='users/'+uid+'/saves/main'
  const db=env.authenticatedContext(uid).firestore()
  const slot=db.doc(path)
  const save={payload_json:JSON.stringify({day:12,facility_level:2}),updated_at:30,day:12,facility_level:2,version:1}
  await slot.set(save)
  for(const stranger of [env.unauthenticatedContext(),env.authenticatedContext('another-player')]){
    const other=stranger.firestore()
    await assertFails(other.doc(path).get())
    await assertFails(other.doc(path).set(save))
    await assertFails(other.doc(path).delete())
    await assertFails(other.collection('users/'+uid+'/saves').get())
  }
  for(const change of [{updated_at:-1},{day:0},{day:100001},{facility_level:7},{version:0},
    {extra:true},{payload_json:'{}'},{payload_json:'x'.repeat(131073)}])await assertFails(slot.update(change))
  await assertFails(db.doc('users/'+uid+'/saves/bad.slot').set(save))
  await slot.update({payload_json:'x'.repeat(131072)})
  await slot.set(save)
  assert.deepEqual((await slot.get()).data(),save)
  assert.equal((await db.collection('users/'+uid+'/saves').get()).size,1)
  console.log('PASS Firestore ownership, slot names, schema, payload bounds, owner listing')
  const google=GoogleAuthProvider.credential(JSON.stringify({sub:'demo-google',email:'test@example.org',email_verified:true}))
  const linked=await linkWithCredential(user,google)
  assert.equal(linked.user.uid,uid)
  assert(!linked.user.isAnonymous)
  const token=await linked.user.getIdToken(true)
  const url='http://127.0.0.1:18088/v1/projects/demo-pinset/databases/(default)/documents/'+path
  const read=async token=>fetch(url,{headers:{Authorization:'Bearer '+token}})
  const res=await read(token)
  assert.equal(res.status,200)
  const snapshot=await res.json()
  assert.equal(snapshot.fields.payload_json.stringValue,save.payload_json)
  const second=env.authenticatedContext(uid).firestore().doc(path)
  await second.set({...save,updated_at:31,day:13})
  const guarded=await fetch(url+'?currentDocument.updateTime='+encodeURIComponent(snapshot.updateTime),{
    method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({fields:snapshot.fields})
  })
  assert.equal((await guarded.json()).error.status,'FAILED_PRECONDITION')
  assert.equal((await second.get()).data().day,13)
  console.log('PASS candidate updateTime precondition rejects a stale write without changing the newer day')
  await signOut(auth)
  assert.equal(auth.currentUser,null)
  const next=(await signInAnonymously(auth)).user
  assert.notEqual(next.uid,uid)
  assert.equal((await read(await next.getIdToken())).status,403)
  console.log('PASS anonymous → emulated Google link, token refresh, save continuity, sign-out, production rejects unsigned JWT')
  // These document current limitations so the audit can distinguish them from protection.
  await slot.set(save)
  assert.equal((await second.get()).data().day,12,'stale writes now blocked? update audit')
  await slot.update({payload_json:'broken'})
  assert.equal((await slot.get()).data().payload_json,'broken')
  console.log('AUDIT reproduced stale overwrite between devices and opaque invalid JSON accepted by rules')
  await slot.delete()
}finally{
  await env.cleanup()
  await deleteApp(app)
}
