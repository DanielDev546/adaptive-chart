const KEYS={profile:"adaptivechart.profile",events:"adaptivechart.events",dataset:"adaptivechart.dataset"};
export const storage={
  get(key,fallback){try{const v=localStorage.getItem(KEYS[key]);return v?JSON.parse(v):fallback;}catch{return fallback;}},
  set(key,value){localStorage.setItem(KEYS[key],JSON.stringify(value));},
  clear(){Object.values(KEYS).forEach(k=>localStorage.removeItem(k));}
};
