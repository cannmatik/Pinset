import {spawnSync} from 'node:child_process'
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync} from 'node:fs'
import {join, resolve} from 'node:path'

const root=resolve(import.meta.dirname,'../..')
mkdirSync(join(root,'.godot'),{recursive:true})
const cwd=mkdtempSync(join(root,'.godot/cloud-'))
const local=port=>({host:'127.0.0.1',port})
writeFileSync(join(cwd,'firestore.rules'),readFileSync(join(root,'firestore.rules')))
writeFileSync(join(cwd,'firebase.json'),JSON.stringify({
  firestore:{rules:'firestore.rules'},
  emulators:{auth:local(19099),firestore:local(18088),ui:{enabled:false},hub:local(14400),logging:local(14500)}
}))
const env={...process.env,CI:'true',FIREBASE_CLI_DISABLE_UPDATE_CHECK:'true'}
for(const key of ['FIREBASE_TOKEN','GOOGLE_APPLICATION_CREDENTIALS','FIREBASE_CONFIG','GOOGLE_CLOUD_PROJECT','GCLOUD_PROJECT'])delete env[key]
const cli=join(import.meta.dirname,'node_modules/firebase-tools/lib/bin/firebase.js')
const run=spawnSync(process.execPath,[cli,'emulators:exec','--project','demo-pinset','--only','auth,firestore',
  'node "'+join(import.meta.dirname,'firebase.mjs')+'"'],{cwd,env,stdio:'inherit',windowsHide:true})
if(run.error)throw run.error
process.exitCode=run.status??1
