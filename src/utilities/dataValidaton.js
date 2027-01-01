import validator from 'validator'
const validateSignupData = (data) => {
const {firstName, email} = data.body;

if(!firstName || !firstName.length>=3){
    throw new Error ("Name is not valid or missed!");
}
else if(!validator.isEmail(email)){
    throw new Error ("Email is not valid or missed!")
}
}

module.exports = {validateSignupData}