import { redirect } from 'next/navigation';
export default function EditorPage({searchParams}) {const edit=typeof searchParams?.edit==='string'?searchParams.edit:'';redirect('/admin?tab=content'+(edit?'&edit='+encodeURIComponent(edit):''));}
