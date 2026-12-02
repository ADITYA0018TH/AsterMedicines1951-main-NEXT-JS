import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Product from '@/models/Product';
import { decodeProductText } from '@/lib/productText';

export async function GET() {
  try {
    await connectDB();
    const categories = await Product.distinct<string>('category');
    return NextResponse.json([...new Set(['All', ...categories.map(decodeProductText)])]);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json({ message: 'Error fetching categories' }, { status: 500 });
  }
}
