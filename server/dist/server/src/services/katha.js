import { execFile as execFileCb } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from '../config.js';
const execFile = promisify(execFileCb);
export const parseWithKatha = async (filePath) => {
    const { stdout, stderr } = await execFile(config.KATHA_CLI_PATH, [filePath], {
        maxBuffer: 20 * 1024 * 1024
    });
    if (stderr && stderr.trim().length > 0) {
        throw new Error(`katha stderr: ${stderr.trim()}`);
    }
    try {
        return JSON.parse(stdout);
    }
    catch {
        throw new Error('katha returned invalid JSON');
    }
};
