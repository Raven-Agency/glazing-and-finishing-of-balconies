import {notFound} from 'next/navigation';
import {profiles} from '../../client-registry';
import {ClientView} from '../../Template';
export const dynamicParams=false;
export function generateStaticParams(){ return [...profiles.keys()].map(clientKey=>({clientKey}));}
async function resolve(input){const {clientKey}=await input.params;const p=profiles.get(clientKey);if(!p)notFound();return p;}
export async function generateMetadata(input){const p=await resolve(input);return {title:p.name+' | Балконы',description:p.summary,robots:{index:false,follow:false},openGraph:{title:p.name+' | Балконы',description:p.summary},icons:{icon:'/client-icon.svg'}};}
export default async function Page(input){const p=await resolve(input);return <ClientView key={p.key} profile={p}/>;}
