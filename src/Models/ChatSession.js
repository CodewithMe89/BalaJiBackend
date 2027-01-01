const mongoose = required('mongoose');

const messageSchema = new mongoose.Schema({
    role:{
        type: String,
        enum:['user','model'],
        required: true
    },
    parts:[{
        text:{
            type:String,
            required: true
        }
    }],
},{_id:false});

const chatSessionSchema = new mongoose.Schema({
    sessionId: {
        type:String,
        required: true,
        index: true,
        unique: true
    },
    message:[messageSchema],
},{timestamps:true})

module.exports = mongoose.model('ChatSession', chatSessionSchema);