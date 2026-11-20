'use strict';
const {service}=require('./server');
service(':memory:',new Map()).listen(8772,'127.0.0.1',()=>console.log('WINCH voice lab: http://127.0.0.1:8772/voice'));
