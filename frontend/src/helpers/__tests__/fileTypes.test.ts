import { describe, it, expect } from 'vitest'
import { getFileTypeInfo } from '../fileTypes'

describe('getFileTypeInfo', () => {
  it('should return image info for image files', () => {
    const jpgInfo = getFileTypeInfo('photo.jpg')
    expect(jpgInfo.category).toBe('image')
    expect(jpgInfo.color).toBe('text-green-500')
    
    const pngInfo = getFileTypeInfo('image.png')
    expect(pngInfo.category).toBe('image')
  })

  it('should return video info for video files', () => {
    const mp4Info = getFileTypeInfo('movie.mp4')
    expect(mp4Info.category).toBe('video')
    expect(mp4Info.color).toBe('text-purple-500')
  })

  it('should return audio info for audio files', () => {
    const mp3Info = getFileTypeInfo('song.mp3')
    expect(mp3Info.category).toBe('audio')
    expect(mp3Info.color).toBe('text-pink-500')
  })

  it('should return spreadsheet info for Excel files', () => {
    const xlsxInfo = getFileTypeInfo('data.xlsx')
    expect(xlsxInfo.category).toBe('spreadsheet')
    expect(xlsxInfo.color).toBe('text-green-600')
  })

  it('should return document info for Word files', () => {
    const docxInfo = getFileTypeInfo('document.docx')
    expect(docxInfo.category).toBe('document')
    expect(docxInfo.color).toBe('text-blue-600')
  })

  it('should return presentation info for PowerPoint files', () => {
    const pptxInfo = getFileTypeInfo('presentation.pptx')
    expect(pptxInfo.category).toBe('presentation')
    expect(pptxInfo.color).toBe('text-orange-600')
  })

  it('should return PDF info for PDF files', () => {
    const pdfInfo = getFileTypeInfo('document.pdf')
    expect(pdfInfo.category).toBe('pdf')
    expect(pdfInfo.color).toBe('text-red-500')
  })

  it('should return code info for code files', () => {
    const jsInfo = getFileTypeInfo('script.js')
    expect(jsInfo.category).toBe('code')
    expect(jsInfo.color).toBe('text-indigo-500')
    
    const vueInfo = getFileTypeInfo('component.vue')
    expect(vueInfo.category).toBe('code')
  })

  it('should return archive info for compressed files', () => {
    const zipInfo = getFileTypeInfo('archive.zip')
    expect(zipInfo.category).toBe('archive')
    expect(zipInfo.color).toBe('text-orange-500')
  })

  it('should return default document info for unknown extensions', () => {
    const unknownInfo = getFileTypeInfo('file.unknown')
    expect(unknownInfo.category).toBe('document')
    expect(unknownInfo.color).toBe('text-gray-500')
  })

  it('should handle files without extensions', () => {
    const noExtInfo = getFileTypeInfo('README')
    expect(noExtInfo.category).toBe('document')
    expect(noExtInfo.color).toBe('text-gray-500')
  })

  it('should be case insensitive', () => {
    const upperCaseInfo = getFileTypeInfo('file.PNG')
    expect(upperCaseInfo.category).toBe('image')
    
    const mixedCaseInfo = getFileTypeInfo('file.JpEg')
    expect(mixedCaseInfo.category).toBe('image')
  })
})
