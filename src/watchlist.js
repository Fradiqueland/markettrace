// Browser-local preferences. Asset IDs preserve chain/contract identity.
export const FAVORITES_KEY='markettrace:favorites:v1';
export function createFavorites(storage, validIds) {
 const valid=new Set(validIds);let ids=[],persistent=true;
 try {const saved=JSON.parse(storage.getItem(FAVORITES_KEY)??'[]');if(!Array.isArray(saved))throw Error('INVALID_FAVORITES');ids=[...new Set(saved.filter(id=>typeof id==='string'&&valid.has(id)))];}
 catch {persistent=false;}
 return {
  list:()=>[...ids],has:id=>ids.includes(id),isPersistent:()=>persistent,
  toggle(id){if(!valid.has(id))return false;ids=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];this.save();return true;},
  save(){try{storage.setItem(FAVORITES_KEY,JSON.stringify(ids));persistent=true;}catch{persistent=false;}},
  reload(){try{const saved=JSON.parse(storage.getItem(FAVORITES_KEY)??'[]');if(!Array.isArray(saved))throw Error('INVALID_FAVORITES');ids=[...new Set(saved.filter(id=>typeof id==='string'&&valid.has(id)))];persistent=true;}catch{persistent=false;}}
 };
}
