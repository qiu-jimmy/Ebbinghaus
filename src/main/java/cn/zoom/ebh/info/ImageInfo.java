package cn.zoom.ebh.info;

import lombok.Data;

/**
     * 图片信息
     */
@Data
public class ImageInfo {
    private int imageIndex;
    private String fileName;
    private byte[] data;
    private String contentType;
    private String pictureId;
    private Integer paragraphIndex;
    private Integer runIndex;
    private Integer imageInParaIndex;
    private int width;
    private int height;
}