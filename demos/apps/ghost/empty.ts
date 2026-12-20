export default new Proxy({}, { get: () => () => "" }) as any;
