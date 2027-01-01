import { v2 as cloudinary } from 'cloudinary';
import fs from 'node:fs/promises';
import dotenv from 'dotenv';
dotenv.config({
  path: './.env',
});

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_CLOUD_API_KEY,
  api_secret: process.env.CLOUDINARY_CLOUD_SECRATE,
});

const uploadOnCloudinary = async (localFilepath) => {
  try {
    if (!localFilepath) {
      console.log('No file path received');
      return null;
    }

    const response = await cloudinary.uploader.upload(localFilepath, {
      resource_type: 'auto',
    });

    return response;
  } catch (error) {
    console.error('Cloudinary error:', error.message);
    return null;
  } finally {
    if (localFilepath) {
      await removeLocalFile(localFilepath).catch((error) => {
        console.error('Failed to remove temporary upload', error);
      });
    }
  }
};

const removeLocalFile = async (localFilepath) => {
  try {
    await fs.unlink(localFilepath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
};

const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    if (!['ok', 'not found'].includes(result.result)) {
      console.error('cloudinary delete returned an unsuccessful result', result);
      return null;
    }
    console.log('cloudinary delete result :: ', result);

    return { result };
  } catch (error) {
    console.error('cloudinary delete Error ', error);
    return null;
  }
};

export { uploadOnCloudinary, deleteFromCloudinary, removeLocalFile };
