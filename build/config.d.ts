declare const config: {
    spinalConnector: {
        protocol: string;
        user: string;
        password: string;
        host: string;
        port: string;
    };
    api: {
        port: string;
    };
    file: {
        path: string;
    };
    preload: {
        idleDelay: number;
        batchSize: number;
        batchDelay: number;
        snapshotAfterScript: boolean;
    };
};
export default config;
