// подключает библиотеку three из папки vendor, чтобы строитель мира работал без браузера: node --import ./tools/bake/three.mjs …
import { register } from 'node:module';
const url = new URL('../../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s==='three') return {url:'${url}',shortCircuit:true}; return n(s,c); }`));
