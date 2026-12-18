// Isolated candidate. Production imports/rating remain unchanged.
import {gradeProfiled} from './grader.js';
import {createStrongLinkSearch} from './strong-links.js';
export function gradeWithSharedGraphs(givens,shape,techniques,{profile=null,reuseGraphs=true,traversal='sets',...options}={}){
 return gradeProfiled(givens,shape,techniques,{...options,profile,
  strongLinkContextFactory:(state,check)=>createStrongLinkSearch(state,{check,reuseGraphs,traversal,profile:profile?(profile.strongLinks??={}):null})});
}

export function gradeWithScratchTraversal(givens,shape,techniques,options={}){
 return gradeWithSharedGraphs(givens,shape,techniques,{...options,traversal:'scratch'});
}
