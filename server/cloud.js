const {S3Client,GetObjectCommand,PutObjectCommand,HeadObjectCommand,DeleteObjectCommand} = require('@aws-sdk/client-s3')
const Bucket = 'synith-media'

function storage(env) {
  if (!env.AWS_ENDPOINT_URL_S3 || !env.AWS_REGION || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) {
    throw new Error('Neon storage requires its endpoint, region and both branch credentials.')
  }
  const s3 = new S3Client({
    endpoint: env.AWS_ENDPOINT_URL_S3, region: env.AWS_REGION, forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
    credentials:{accessKeyId:env.AWS_ACCESS_KEY_ID,secretAccessKey:env.AWS_SECRET_ACCESS_KEY}
  })
  const send = (Command, Key, options) => s3.send(new Command({Bucket,Key,...options}))
  return {
    get: (key,range) => send(GetObjectCommand,key,{Range:range}),
    remove: key => send(DeleteObjectCommand,key),
    head: key => send(HeadObjectCommand,key),
    put: (key,body,mime,digest) => send(PutObjectCommand,key,{
      Body:body,ContentType:mime,Metadata:{sha256:digest},IfNoneMatch:'*'
    })
  }
}
module.exports = storage
