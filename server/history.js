const {sequelize,Song,User} = require('./models')
const {QueryTypes} = require('sequelize')

async function record(userId,songId,transaction) {
  await sequelize.query(`INSERT INTO listening_history(user_id,song_id) VALUES ($1,$2)
    ON CONFLICT(user_id,song_id) DO UPDATE SET last_played=now(), plays=listening_history.plays+1`,
    {bind:[userId,songId],transaction})
}
async function recent(userId) {
  const rows = await sequelize.query(`SELECT song_id FROM listening_history WHERE user_id=$1
    ORDER BY last_played DESC LIMIT 25`,{bind:[userId],type:QueryTypes.SELECT})
  const songs = await Song.findAll({
    where:{status:'approved',id:rows.map(r=>r.song_id)},
    include:[{model:User,as:'artist',attributes:['username']}]
  })
  const byId = new Map(songs.map(song=>[song.id,song]))
  return rows.map(r=>byId.get(r.song_id)).filter(Boolean)
}
async function insights(artistId) {
  const [row] = await sequelize.query(`SELECT count(DISTINCT user_id)::int AS listeners,
    count(DISTINCT user_id) FILTER (WHERE last_played >= now()-interval '30 days')::int AS active
    FROM listening_history h JOIN songs s ON s.id=h.song_id WHERE s.artist_id=$1`,
    {bind:[artistId],type:QueryTypes.SELECT})
  return row
}
module.exports = {record,recent,insights}
