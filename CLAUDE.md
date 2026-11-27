# Foreword
The purpose of this project is for me to learn and observe what you do 
I'm not fluent with next.js/postgresql, so whenever i ask you to perform a big task you'll create a document inside ./documentaion/tasks with files named with (timestamp: yyyymmddhhmmss - [task name].md ) in which you'll put a highlevel overview of what you're going to do, then go a little more indepth (with sample code?) of the implementation so I as a developer can learn from the process



read documentation /Users/louisdedecker/Documents/development/projects/20260611 scraper - events - api/documentation/events-documentation

# This project has 2 parts

## REST api part
- tech: next.js ? : confirm

- this project will be hosted on the same VPS as the n8N that scraped data
- create api : 
  - GET /events/
    - params:
      - venue
      - language
    - returns the data from the json files (reads them on the disk)
    - suggest how to avoid people abusing from the api ? throttling too many calls from same ip?
  - POST/PUT (you tell me ) /events/fetch
    - auth token (hardcoded in .env file)
    - what it does is reading the scraped json files and put them all in a postgresql database
- postgresql database
  - explain how to setup it
  - create documentation file explaining the table structure based on the scraped json file structure
  

## website that consumes the data
features
- list of events with filters
- if unauthenticated users: consult the list
  - thumbnail, title of event..
  - if concert event type: play button that opens youtube with as search term the even title
- authentication process
  - when user is authenticated
  - consult events but has extra options:
    - like button
    - dislike button
    - will attend button


## tech stack
- next js
- typescript

