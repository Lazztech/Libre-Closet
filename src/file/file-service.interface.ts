import { MultipartFile } from '@fastify/multipart';
import { File } from 'src/dal/entity/file.entity';
import { Readable } from 'stream';

export interface FileServiceInterface {
  /**
   * @param file FileUpload with readableStream & supporting information on the upload
   * @param userId user responsible for the file
   * @returns imageFileName as it's stored from the upload
   */
  storeImageFromFileUpload(
    upload: MultipartFile | undefined,
    userId: any,
  ): Promise<File>;
  copyImage(
    sourceFileName: string,
    userId?: number,
    rotation?: number,
  ): Promise<File | undefined>;
  delete(fileName: string): Promise<void>;
  deleteById(fileId: any, userId: any): Promise<any>;
  get(fileName: string): Promise<Readable | undefined>;
  getByShareableId(shareableId: string): Promise<Readable | undefined>;
}
