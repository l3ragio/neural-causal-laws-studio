import {build} from 'esbuild'
import {mkdirSync,writeFileSync,copyFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('dist',{recursive:true})
const result=await build({entryPoints:['src/App.tsx'],bundle:true,jsx:'automatic',minify:true,target:'es2022',outfile:'dist/studio.js',metafile:true,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})
assert.ok(!Object.keys(result.metafile.inputs).some(path=>path.startsWith('/')||path.includes('..')||path.includes(':')))
writeFileSync('dist/index.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Five interactive laboratories for causal laws, recurrent memory and intervention recovery."><title>Neural Causal Laws Studio · Davide Bragetti</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./studio.css"><body><div id="root"></div><noscript>Enable JavaScript to run the finite experiments.</noscript><script src="./studio.js"></script></body></html>')
copyFileSync('public/observations.json','dist/observations.json')
copyFileSync('public/mnist-samples.json','dist/mnist-samples.json')
copyFileSync('public/NOTICE.txt','dist/NOTICE.txt')
assert.deepEqual(readdirSync('dist').sort(),['NOTICE.txt','index.html','mnist-samples.json','observations.json','studio.css','studio.js'])
