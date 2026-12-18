// Isolated candidate. Production imports/rating remain unchanged.
import {gradeProfiled} from './grader.js';
import {createStrongLinkSearch} from './strong-links.js';
export function gradeWithSharedGraphs(givens,shape,techniques,{profile=null,reuseGraphs=true,...options}={}){
 return gradeProfiled(givens,shape,techniques,{...options,profile,
  strongLinkContextFactory:(state,check)=>createStrongLinkSearch(state,{check,reuseGraphs,profile:profile?(profile.strongLinks??={}):null})});
}
