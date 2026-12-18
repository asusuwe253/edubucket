declare module "mammoth" {
  type Image = {
    contentType: string;
    read(encoding: "base64"): Promise<string>;
  };
  type ConvertResult = { value: string; messages: unknown[] };
  const mammoth: {
    convertToHtml(
      input: { buffer: Buffer },
      options?: {
        convertImage?: unknown;
      }
    ): Promise<ConvertResult>;
    images: {
      imgElement(handler: (image: Image) => Promise<{ src: string }>): unknown;
    };
  };
  export default mammoth;
}
