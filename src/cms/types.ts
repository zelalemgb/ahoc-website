export type Image = {asset?:boolean;url?:string;alt?:string};
export function urlForImage(source:Image){ return {width:(_size:number)=>({height:(_size:number)=>({url:()=>source.url??''}),url:()=>source.url??''})}; }
