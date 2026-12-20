const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const assert = require('node:assert/strict')
const releases = require('./releases.json')
const { sequelize, User, Song, Album, AlbumSong } = require('../models')

const directory = path.resolve(__dirname, '../uploads')
const artists = [...new Set(releases.map(group => group.artist))]
const emailFor = name => name.toLowerCase().replaceAll(' ', '-') + '@catalog.invalid'

async function readCatalog() {
  const {parseFile} = await import('music-metadata')
  const rows = []
  for (const {artist, album, genre, tracks} of releases) {
    for (const [index, track] of tracks.entries()) {
      const file = path.join(directory,'songs',track.filePath)
      await fs.access(path.join(directory,'covers',track.coverPath))
      assert.equal(crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex'),track.sha256)
      const {format} = await parseFile(file,{duration:true,skipCovers:true})
      assert.ok(format.duration > 0 && ['MPEG 1 Layer 3','MPEG-4/AAC'].includes(format.codec),track.filePath)
      const mime = track.mime || 'audio/mpeg'
      assert.equal(mime,format.codec === 'MPEG-4/AAC' ? 'audio/mp4' : 'audio/mpeg')
      rows.push({...track,artist,album,genre,mime,trackNo:index+1,duration:Math.round(format.duration)})
    }
  }
  return rows
}

async function importCatalog(rows) {
  assert.equal(rows.length,45)
  assert.equal(new Set(rows.map(r=>r.filePath)).size,45)
  return sequelize.transaction(async transaction => {
    await sequelize.query('SELECT pg_advisory_xact_lock(5928192)', {transaction})
    const existing = await Song.findAll({where:{filePath:rows.map(r=>r.filePath)},transaction})
    if (existing.length) {
      assert.equal(existing.length,rows.length,'Partial catalog found. Inspect before making changes.')
      const byFile = new Map(existing.map(song=>[song.filePath,song]))
      const albums = await Album.findAll({where:{artistId:existing.map(r=>r.artistId)},transaction})
      const users = await User.findAll({where:{id:existing.map(r=>r.artistId),catalogOnly:true},transaction})
      const links = await AlbumSong.findAll({where:{songId:existing.map(r=>r.id)},transaction})
      for (const row of rows) {
        const song = byFile.get(row.filePath)
        assert.equal(song?.title,row.title)
        assert.ok(users.some(u=>u.id===song.artistId && u.username===row.artist))
        assert.ok(albums.some(a=>a.artistId===song.artistId && a.title===row.album &&
          links.some(l=>l.albumId===a.id && l.songId===song.id && l.trackNo===row.trackNo)))
      }
      return 'Existing catalog verified'
    }
    const {Op} = require('sequelize')
    const conflicts = await User.count({where:{[Op.or]:[{username:artists},{email:artists.map(emailFor)}]},transaction})
    assert.equal(conflicts,0,'Artist identity conflict')
    const profiles = await User.bulkCreate(artists.map(username=>({
      username,email:emailFor(username),password:'!',role:'artist',artistStatus:'approved',catalogOnly:true
    })),{transaction,returning:true,validate:true})
    const artistId = name => profiles.find(p=>p.username===name).id
    const albums = await Album.bulkCreate(releases.map(({artist,album,genre,tracks})=>({
      artistId:artistId(artist),title:album,coverPath:tracks[0].coverPath,genre,status:'published'
    })),{transaction,returning:true})
    const songs = await Song.bulkCreate(rows.map(({artist,title,genre,duration,filePath,coverPath})=>({
      artistId:artistId(artist),title,genre,duration,filePath,coverPath,status:'approved'
    })),{transaction,returning:true})
    await AlbumSong.bulkCreate(rows.map(row=>({
      songId:songs.find(song=>song.filePath===row.filePath).id,
      albumId:albums.find(a=>a.title===row.album && a.artistId===artistId(row.artist)).id,
      trackNo:row.trackNo
    })),{transaction})
    return {artists:profiles.length,albums:albums.length,songs:songs.length}
  })
}
module.exports = {readCatalog,importCatalog,directory}
