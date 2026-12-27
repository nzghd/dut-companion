import { readAndCheck, reportError, seedPath } from './report';

try {
  readAndCheck(process.argv[2] ?? seedPath);
} catch (error) {
  reportError(error);
}
