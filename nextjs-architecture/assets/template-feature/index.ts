// Public API of the __FEATURE_NAME__ feature.
// Export ONLY what other layers (app/, other features) may use.
// Every export here is a contract — keep it minimal.

export { __FEATURE_PASCAL__List } from './components/__FEATURE_NAME__-list';
export { create__FEATURE_PASCAL__ } from './server/actions';
export { get__FEATURE_PASCAL__ById, list__FEATURE_PASCAL__s } from './server/queries';
export type { __FEATURE_PASCAL__, Create__FEATURE_PASCAL__Input } from './types';
