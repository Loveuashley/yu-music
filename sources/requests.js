// 隔离依赖的诊断输出，避免它在请求失败时把整个响应写到终端。
const { Worker, isMainThread, parentPort } = require('node:worker_threads');

if (!isMainThread) {
  console.log = console.info = console.error = console.warn = () => {};
  delete process.env.NETEASE_COOKIE;
  const api = require('@neteasecloudmusicapienhanced/api');
  parentPort.on('message', async ({ id, method, options }) => {
    try {
      const { body } = await api[method](options);
      parentPort.postMessage({ id, body });
    } catch (error) {
      parentPort.postMessage({ id, failed: true, code: error.body?.code });
    }
  });
}

function createRequests() {
  const pending = new Map();
  let worker, serial = 0;
  function start() {
    const instance = new Worker(__filename, { stdout: true, stderr: true });
    instance.stdout.resume();
    instance.stderr.resume();
    instance.on('message', ({ id, body, failed, code }) => {
      const job = pending.get(id);
      if (!job) return;
      clearTimeout(job.timer);
      pending.delete(id);
      if (failed) job.reject({ body: { code } });
      else job.resolve({ body });
    });
    function stopped() {
      if (worker !== instance) return;
      worker = undefined;
      for (const job of pending.values()) {
        clearTimeout(job.timer);
        job.reject(Error('音源请求已断开'));
      }
      pending.clear();
    }
    instance.on('error', stopped);
    instance.on('exit', stopped);
    return instance;
  }
  function request(method, options) {
    worker ??= start();
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Error('请求超时'));
      }, 25000);
      pending.set(id, { resolve, reject, timer });
      worker.postMessage({ id, method, options });
    });
  }
  return { request, close: () => worker?.terminate() };
}

module.exports = { createRequests };
