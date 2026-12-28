import {database} from '../lib/database.js'
import {createHandler} from '../lib/handler.js'

export default {fetch:createHandler(database,process.env)}

