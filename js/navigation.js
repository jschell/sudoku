// Every navigation intent invalidates pending work from older destinations.
export class Navigation {
  constructor(canUse=()=>true){this.epoch=0;this.canUse=canUse;}
  begin(){return ++this.epoch;}
  valid(token){return token===this.epoch&&this.canUse();}
}
