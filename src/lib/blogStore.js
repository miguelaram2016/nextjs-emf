import 'server-only';
import { commands,redisConfigured } from './contactSecurityStore';
import { blogPosts } from '../app/blog/data';
const KEY='elmar:blog:v1:posts';
const statuses=['draft','published','archived'];
const categories=['Fitness Basics','Training Tips','Education','Nutrition'];
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function validatePost(body) {
  if (!body || typeof body!=='object') throw new Error('Invalid post');
  const text=(key,max)=>{const v=body[key];if(typeof v!=='string'||v.length>max)throw new Error('Invalid '+key);return v.trim();};
  const slug=text('slug',100),title=text('title',180),excerpt=text('excerpt',500),content=text('content',30000),category=text('category',60),date=text('date',10),status=text('status',20);
  if(!slugPattern.test(slug)||!title||!categories.includes(category)||!statuses.includes(status)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Invalid post fields');
  if(status==='published'&&(!excerpt||!content))throw new Error('Published posts require an excerpt and content');
  return {slug,title,excerpt,content,category,date,status,updatedAt:new Date().toISOString()};
}
function seed(){return blogPosts.map(p=>({...p,status:'published',source:'built-in'}));}
function decode(v){try{return typeof v==='string'?JSON.parse(v):v;}catch{return null;}}
export async function allPosts({fallback=false}={}) {
  let data;
  try {
    if (!(await redisConfigured())) throw new Error('Storage not configured');
    [data]=await commands([['HGETALL',KEY]]);
  } catch(error) {if(fallback)return seed();throw error;}
  const values=Array.isArray(data)?data.filter((_,i)=>i%2===1):Object.values(data||{});
  const saved=values.map(decode).filter(p=>p&&slugPattern.test(p.slug)&&statuses.includes(p.status)&&typeof p.content==='string');
  const map=new Map(seed().map(p=>[p.slug,p]));
  for(const p of saved)map.set(p.slug,p);
  return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title));
}
export async function savePost(body,editing=false) {
  const post=validatePost(body);
  const current=await allPosts();
  const old=current.find(p=>p.slug===post.slug);
  if(editing&&!old)throw new Error('Post not found');
  if(!editing&&old)throw new Error('Slug already exists');
  if(!old&&current.length>=200)throw new Error('Post limit reached');
  if(editing)await commands([['HSET',KEY,post.slug,JSON.stringify(post)]]);
  else {const [created]=await commands([['HSETNX',KEY,post.slug,JSON.stringify(post)]]);if(Number(created)!==1)throw new Error('Slug already exists');}
  return post;
}
