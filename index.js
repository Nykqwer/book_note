import express from "express";
import bodyParser from "body-parser";
import axios from "axios";
import pg from "pg";
import env from "dotenv";


env.config();

const app = express();
const port = 3000;

app.use(express.static("public"));
app.use(bodyParser.urlencoded({extended: true}));


const db = new pg.Client({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASS,
  port:process.env.DB_PORT,
})

db.connect();


let books = [
{isbn:"0439023528",rate:"10"},
{isbn:"0439139591",rate:"5"},
{isbn:"0439358071",rate:"4"},
];

  //"9780439023528",
  //"9780439139591",
  //"9780439358071"

app.get("/", async (req, res) => {


 const sortValue = req.query.sort; // "best" or "recent"

  let query = "SELECT * FROM book"; // default

  if (sortValue === "best") {
    // highest rated first
    query += " ORDER BY rate DESC";
  } else if (sortValue === "recent") {
    // most recently read first
    query += " ORDER BY date DESC";
  }

  const result = await db.query(query);


  books = result.rows;


  try {
    // create an array of promises
    const promises = books.map(book => 
      axios.get(`https://www.googleapis.com/books/v1/volumes?q=isbn:${book.isbn}`)
    );

    // wait for all API calls to finish
    const results = await Promise.all(promises);


    // extract descriptions
    const descriptions = results.map((r, index) => {
      const info = r.data.items?.[0]?.volumeInfo;



  // Format PostgreSQL Date for each book
  const jsDate = new Date(books[index].date);
  const formattedDate =
    jsDate.getFullYear() +
    "-" +
    String(jsDate.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(jsDate.getDate()).padStart(2, "0");

      return {
        title: info?.title || "No Title",
        description: info?.description || "No Description",
        isbn: info?.industryIdentifiers[0].identifier || "no isbn",
        rate: books[index].rate,
        date: formattedDate,
        id: books[index].id
        
      };
    });




    res.render("main.ejs", {descriptions: descriptions});

  } catch (err) {
    console.log(err);
    res.send("Error fetching API");
  }
});

app.post("/add", async (req,res)=>{

  const isbn = req.body.isbn;
  const rate = req.body.rate;

    const today = new Date();

    const year = today.getFullYear();
    const day = String(today.getDate()).padStart(2, "0");
    const month = String(today.getMonth() + 1).padStart(2, "0"); 

    const formatted = `${year}-${month}-${day}`;

     if(!isbn || !rate) return res.send("missing fields");

    try{

      await db.query("INSERT INTO book (isbn,rate,date) VALUES ($1,$2,$3)",
        [isbn,rate,formatted]
      )
      
  const exists = books.find(book => book.isbn == isbn);

  if(exists) return res.send("book is already added");

  res.redirect("/");

    }catch(err){
      console.log(err);
    }


});

app.post("/edit", async(req,res) => {
  const rate = req.body.updatedRate;
  const id = req.body.id

  
  try{
    await db.query("UPDATE book SET rate = $1 WHERE id = $2;",
      [rate,id]
    );
   res.redirect("/");
  }catch(err){
    console.log(err);
  }
});



app.post("/delete", async(req,res)=>{
  const id = req.body.id;

  try{
    await db.query("DELETE FROM book WHERE id = $1",
      [id]
    );
    res.redirect("/");
  }catch(err){
    console.log(err);
  }

})

app.listen(port, ()=>{
    console.log(`the server is running on https://localhost//${port}`)
})