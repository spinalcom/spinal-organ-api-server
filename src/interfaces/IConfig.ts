/*
 * Copyright 2022 SpinalCom - www.spinalcom.com
 * 
 * This file is part of SpinalCore.
 * 
 * Please read all of the following terms and conditions
 * of the Free Software license Agreement ("Agreement")
 * carefully.
 * 
 * This Agreement is a legally binding contract between
 * the Licensee (as defined below) and SpinalCom that
 * sets forth the terms and conditions that govern your
 * use of the Program. By installing and/or using the
 * Program, you agree to abide by all the terms and
 * conditions stated or referenced herein.
 * 
 * If you do not agree to abide by these terms and
 * conditions, do not demonstrate your acceptance and do
 * not install or use the Program.
 * You should have received a copy of the license along
 * with this file. If not, see
 * <http://resources.spinalcom.com/licenses.pdf>.
 */

export interface IConfig {
    spinalConnector: {
        protocol: string;
        user: string;
        password: string;
        host: string;
        port: number | string;
    }
    api: {
        port: number | string;
    },
    file: {
        path: string
    },
    preload: IPreloadConfig,
}

/**
 * How the organ preloads : which window of the day counts as work hours, and
 * how gently the snapshot loader works in the background.
 *
 * A host embedding the API server fills it in its own middleware config, which
 * is what the preloading actually reads.
 */
export interface IPreloadConfig {
    /** start of the work hours, in minutes since midnight */
    workHoursStart: number;
    /** end of the work hours, in minutes since midnight */
    workHoursEnd: number;
    /** ms without any request before the snapshot loader loads a batch */
    idleDelay: number;
    /** number of nodes the snapshot loader loads at once */
    batchSize: number;
    /** ms the snapshot loader waits between two batches */
    batchDelay: number;
    /**
     * write the node snapshot once the preloading script is done, so that the
     * next start during the work hours has a fresh one. Defaults to true.
     */
    snapshotAfterScript?: boolean;
}