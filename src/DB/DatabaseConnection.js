const mongoose = require('mongoose')
const dotenv = require('dotenv')

dotenv.config();
let isConnected = false;
const connectDB = async () => {
    if(isConnected) return;
    try{
        const db = await mongoose.connect(process.env.PRODUCT_URI);
        isConnected = db.connections[0].readyState === 1;
        console.log("DataBase is connected Successfully!")
    }
    catch(err){
        console.log("DataBase is not connected Successfully!", err.message)
    }
}

module.exports = connectDB