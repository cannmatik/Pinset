import {protect} from './_lib/access.mjs'
import {editor} from './_lib/content.mjs'
export default protect(['GET','POST'],editor,{limit:2810000})
