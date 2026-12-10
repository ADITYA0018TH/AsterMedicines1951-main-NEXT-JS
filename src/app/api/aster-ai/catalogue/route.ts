import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Product from '@/models/Product';
export async function POST(request: Request) {
 if(process.env.ASTER_PUBLIC_CATALOGUE_ENABLED!=='true') return new NextResponse(null,{status:404});
 const body=await request.json().catch(()=>null);
 if(typeof body?.question!=='string'||body.question.length>500||!body.question.trim()) return NextResponse.json({message:'Invalid search'},{status:400});
 const terms=body.question.match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu)?.filter((x:string)=>!['what','about','product','please','tell','show','strength','packaging','storage','shelf','life','composition','hai','batao'].includes(x.toLowerCase())).slice(0,8)??[];
 if(!terms.length)return NextResponse.json({products:[],message:'Enter a product or composition name.'});
 try {
 await connectDB();
 const patterns=terms.map((term:string)=>new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'));
 const products=await Product.find({$or:patterns.flatMap((p:RegExp)=>[{name:p},{composition:p}])}).select('name composition strengthVariants packagingOptions storageConditions shelfLife -_id').limit(8).maxTimeMS(3000);
 return NextResponse.json({products:products.map(p=>({name:p.name,composition:p.composition,strengthVariants:p.strengthVariants,packagingOptions:p.packagingOptions,storageConditions:p.storageConditions,shelfLife:p.shelfLife})),message:'Catalogue information only. Confirm specifications with Aster Medicines.'},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({message:'Catalogue unavailable'},{status:503});}
}
