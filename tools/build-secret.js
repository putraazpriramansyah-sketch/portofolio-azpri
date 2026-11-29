/* Pakai: node tools/build-secret.js tools/secret.config.json  -> menulis secret-data.js di root project.
   (Atau pakai secret-builder.html di browser tanpa install apa-apa.) JANGAN commit file config yang berisi kunci asli ke GitHub. */
const fs = require('fs'), path = require('path'), core = require('../secret-core.js');
const cfgPath = process.argv[2] || path.join(__dirname, 'secret.config.json');
core.build(JSON.parse(fs.readFileSync(cfgPath, "utf8"))).then(js => { fs.writeFileSync(path.join(__dirname, '..', 'secret-data.js'), js); console.log('secret-data.js ditulis (' + js.length + ' byte)'); });
