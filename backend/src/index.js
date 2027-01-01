import app from './app.js'
import dotenv from 'dotenv'
import connectDB from './db/index.js'
import { startNotificationJobs } from './jobs/notification.jobs.js'
import { startTrashPurgeJob } from './jobs/trash.jobs.js'

dotenv.config({
    path: './.env',
})

const PORT = process.env.PORT || 3000

connectDB()
    .then(() => {
        startNotificationJobs()
        startTrashPurgeJob()
        app.listen(PORT, () => console.log(`Server is running on PORT: ${PORT}`))
    })
    .catch((err) => {
        console.log('MongoDB connection error ✅', err)
        process.exit(1)
    })


