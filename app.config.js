const { expo } = require('./app.json');
module.exports = () => {
  const development = process.env.BOUNDARY_DEVELOPMENT === '1';
  const concept = process.env.BOUNDARY_CONCEPT === '1';
  const config = {
    ...expo,
    ...(development || concept ? {
      name: development ? 'Boundary Cricket Development' : 'Boundary Cricket Concept',
      slug: development ? `${expo.slug}-development` : `${expo.slug}-concept`,
      android: { ...expo.android, package: `${expo.android.package}.${development ? 'development' : 'concept'}` },
    } : {}),
  };
  return {
    ...config,
    ...(process.env.BOUNDARY_WEB_EXPORT === '1' ? {
      experiments: { baseUrl: '/app' },
      web: { name: 'Boundary Cricket', shortName: 'Boundary', bundler: 'metro', output: 'single' },
    } : {}),
  };
};
