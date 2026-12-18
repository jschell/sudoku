// Isolated candidate. Production imports/rating remain unchanged.
import {gradeProfiled} from './grader.js';
import {createStrongLinkSearch} from './strong-links.js';
export function gradeWithSharedGraphs(givens,shape,techniques,{profile=null,...options}={}){
 return gradeProfiled(givens,shape,techniques,{...options,profile,
  strongLinkContextFactory:(state,check)=>createStrongLinkSearch(state,{check,profile:profile?(profile.strongLinks??={}):null})});
}
