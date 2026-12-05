const fs = require('fs');
const path = require('path');

function loadPublicEnv() {
  const env = {};
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key.startsWith('EXPO_PUBLIC_')) {
        env[key] = val;
      }
    }
  }
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_') && process.env[key] !== undefined) {
      env[key] = process.env[key];
    }
  }
  return env;
}

function inlineExpoPublicEnvPlugin({ types: t }) {
  const publicEnv = loadPublicEnv();
  return {
    visitor: {
      MemberExpression(memberPath) {
        if (
          memberPath.get('object').matchesPattern('process.env') &&
          memberPath.node.property &&
          memberPath.node.property.type === 'Identifier' &&
          memberPath.node.property.name.startsWith('EXPO_PUBLIC_')
        ) {
          const val = publicEnv[memberPath.node.property.name] ?? '';
          memberPath.replaceWith(t.stringLiteral(val));
        }
      },
    },
  };
}

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [inlineExpoPublicEnvPlugin],
};
