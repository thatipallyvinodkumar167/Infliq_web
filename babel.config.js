const fs = require('fs');
const path = require('path');

/**
 * Metro does not tree-shake, so `import { Heart } from 'lucide-react-native'` ships all 1,600+ icons (~1.9 MB).
 * This rewrites each named import to its own file. Source code keeps using the normal import.
 */
function lucideImports({ types: t }) {
  const files = new Map();
  const index = fs.readFileSync(path.join(__dirname, 'node_modules/lucide-react-native/dist/esm/lucide-react-native.js'), 'utf8');
  for (const [, names, file] of index.matchAll(/export \{([^}]+)\} from '\.\/icons\/([\w-]+)\.js'/g)) {
    for (const [, name] of names.matchAll(/default as (\w+)/g)) files.set(name, file);
  }
  return {
    name: 'lucide-imports',
    visitor: {
      ImportDeclaration(p) {
        if (p.node.source.value !== 'lucide-react-native' || p.node.importKind === 'type') return;
        const out = [];
        for (const s of p.node.specifiers) {
          if (s.importKind === 'type') continue;
          const file = t.isImportSpecifier(s) && files.get(s.imported.name);
          out.push(file
            ? t.importDeclaration([t.importDefaultSpecifier(s.local)], t.stringLiteral(`lucide-react-native/dist/esm/icons/${file}`))
            // Types such as LucideIcon are erased later; anything else still resolves from the package.
            : t.importDeclaration([s], t.stringLiteral('lucide-react-native/dist/esm/createLucideIcon')));
        }
        p.replaceWithMultiple(out);
      },
    },
  };
}

module.exports = (api) => {
  api.cache(true);
  return { presets: ['babel-preset-expo'], plugins: [lucideImports] };
};
