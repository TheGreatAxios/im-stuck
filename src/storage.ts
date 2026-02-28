import { config } from "./config";
import { sha256Hex } from "./hash";

export interface StoredArtifact {
  uri: string;
  hash: string;
  managed: boolean;
}

export class StorageService {
  normalizeInputArtifact(uri: string, providedHash?: string): StoredArtifact {
    return {
      uri,
      hash: providedHash ?? sha256Hex(uri),
      managed: false
    };
  }

  storeManagedArtifact(content: string, prefix: "task" | "response"): StoredArtifact {
    const hash = sha256Hex(content);
    const uri = `s3://${config.managedS3.bucket}/${prefix}/${hash}.json`;
    return {
      uri,
      hash,
      managed: true
    };
  }
}
